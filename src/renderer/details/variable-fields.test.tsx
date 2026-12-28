// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { elementIdOf, FIELD } from "../../common/views/cluster-creation";
import { topologyVariablesOf, variableFieldsOf } from "../../common/views/variable-schemas";
import { CREATION_IDS } from "./creation-field";
import { VariableFields } from "./variable-fields";

import type { KubeObjectData } from "../../common/status/index";
import type { FieldId } from "../../common/views/cluster-creation";
import type { VariableInputs } from "../../common/views/variable-schemas";
import type { FieldSays } from "./creation-field";

// The fields of the variables of a class, as the form that creates a Cluster draws them (SPEC-0024, U4 in part: P5, P6,
// "The variables").

function classWith(variables: Readonly<Record<string, { schema: object; required?: boolean }>>): KubeObjectData {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "ClusterClass",
    metadata: { name: "quick-start", namespace: "default" },
    spec: {
      variables: Object.entries(variables).map(([name, { schema, required = false }]) => ({
        name,
        required,
        schema: { openAPIV3Schema: schema },
      })),
    },
  };
}

const REGION = { required: true, schema: { type: "string", enum: ["eu-west", "us-east"] } };
const MTU = { schema: { type: "integer", default: 1500, minimum: 500, maximum: 9000 } };
const NETWORK = {
  type: "object",
  required: ["cidr"],
  properties: { cidr: { type: "string", format: "cidr" }, mtu: MTU.schema },
};

let inputs: VariableInputs = new Map();
const onLeave = vi.fn();

afterEach(() => {
  cleanup();
  inputs = new Map();
  onLeave.mockClear();
});

function draw(clusterClass: KubeObjectData, { says = new Map<FieldId, FieldSays>(), open = true } = {}) {
  const fields = variableFieldsOf(clusterClass);

  function Form() {
    const [typed, setTyped] = useState(inputs);
    const [isOpen, setOpen] = useState(open);

    inputs = typed;
    return (
      <VariableFields
        fields={fields}
        inputs={typed}
        change={setTyped}
        saysOf={(field) => says.get(field) ?? { refusals: [] }}
        onLeave={onLeave}
        isOpen={isOpen}
        setOpen={setOpen}
      />
    );
  }

  const view = render(<Form />);

  return { ...view, sent: () => topologyVariablesOf(fields, inputs).variables };
}

const rowOf = (name: string, member?: string) => {
  const field = FIELD.variable(name, member);
  const row = screen.getAllByTestId(CREATION_IDS.field).find((each) => each.dataset.capiField === field);

  if (row === undefined) throw new Error(`no row of ${field}`);
  return row;
};
const controlOf = (name: string, member?: string) => {
  const control = document.getElementById(elementIdOf(FIELD.variable(name, member)));

  if (control === null) throw new Error(`no control of ${name}`);
  return control as HTMLInputElement;
};
const type = (control: HTMLElement, value: string) => fireEvent.change(control, { target: { value } });
const pick = (control: HTMLElement, label: string) => {
  const option = within(control).getByRole<HTMLOptionElement>("option", { name: label });

  fireEvent.change(control, { target: { value: option.value } });
};

describe("the variables of a class in the form (SPEC-0024, The variables)", () => {
  it("draws nothing for a class with none", () => {
    expect(draw(classWith({})).container.innerHTML).toBe("");
  });

  it("has those that the class requires open, and the others behind a button that counts them", () => {
    draw(classWith({ mtu: MTU, region: REGION, debug: { schema: { type: "boolean" } } }), { open: false });

    expect(screen.getByText("Variables that the class requires")).toBeTruthy();
    expect(screen.getByText("The Cluster keeps these values in clear, for whoever may read it.")).toBeTruthy();
    expect(rowOf("region")).toBeTruthy();
    expect(screen.getAllByTestId(CREATION_IDS.field)).toHaveLength(1);

    const more = screen.getByTestId(CREATION_IDS.moreVariables);

    expect([more.textContent, more.getAttribute("aria-expanded")]).toEqual(["2 more variables, not set", "false"]);
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(more.getAttribute("aria-controls") ?? "")?.contains(rowOf("mtu"))).toBe(true);
    pick(controlOf("debug"), "true");
    type(controlOf("mtu"), "1400");
    expect(more.textContent).toBe("2 more variables, 2 set");
    fireEvent.click(more);
    expect(screen.getAllByTestId(CREATION_IDS.field)).toHaveLength(1);
  });

  it("has no title with none that is required, no button with none that is not, and says one as one", () => {
    draw(classWith({ mtu: MTU }));
    expect(screen.queryByText("Variables that the class requires")).toBeNull();
    expect(screen.getByTestId(CREATION_IDS.moreVariables).textContent).toBe("1 more variable, not set");
    cleanup();
    draw(classWith({ region: REGION }));
    expect(screen.queryByTestId(CREATION_IDS.moreVariables)).toBeNull();
  });
});

describe("the field of a variable", () => {
  it("writes a text, a number, a choice and JSON", () => {
    const { sent } = draw(
      classWith({
        region: REGION,
        zone: { schema: { type: "string" } },
        mtu: MTU,
        zones: { schema: { type: "array" } },
      }),
    );

    pick(controlOf("region"), "us-east");
    type(controlOf("zone"), "a");
    type(controlOf("mtu"), "1400");
    type(controlOf("zones"), '["a"]');
    expect(controlOf("zones").tagName).toBe("TEXTAREA");
    expect(sent()).toEqual([
      { name: "region", value: "us-east" },
      { name: "zone", value: "a" },
      { name: "mtu", value: 1400 },
      { name: "zones", value: ["a"] },
    ]);
    expect(controlOf("mtu").value).toBe("1400");

    pick(controlOf("region"), "Not set");
    type(controlOf("zone"), "");
    expect(sent()?.map(({ name }) => name)).toEqual(["mtu", "zones"]);
  });

  it("has a box for an object, and its members once it is on; one that the class requires has no box", () => {
    const { sent } = draw(
      classWith({ network: { schema: NETWORK }, storage: { required: true, schema: NETWORK }, region: REGION }),
    );
    const members = () => screen.getAllByTestId(CREATION_IDS.field).map(({ dataset }) => dataset.capiField);

    expect(screen.queryByLabelText("Set storage")).toBeNull();
    expect(members()).toContain(FIELD.variable("storage", "cidr"));
    expect(members()).not.toContain(FIELD.variable("network", "cidr"));

    fireEvent.click(screen.getByLabelText("Set network"));
    expect(sent()?.at(0)).toEqual({ name: "network", value: {} });
    type(controlOf("network", "cidr"), "10.0.0.0/8");
    type(controlOf("network", "mtu"), "1400");
    expect(sent()?.at(0)).toEqual({ name: "network", value: { cidr: "10.0.0.0/8", mtu: 1400 } });

    fireEvent.click(screen.getByLabelText("Set network"));
    expect(sent()?.map(({ name }) => name)).toEqual(["storage"]);
    fireEvent.click(screen.getByLabelText("Set network"));
    expect(controlOf("network", "cidr").value).toBe("10.0.0.0/8");
  });

  it("turns into JSON and back with its value", () => {
    const { sent } = draw(classWith({ network: { schema: NETWORK } }));

    fireEvent.click(screen.getByLabelText("Set network"));
    type(controlOf("network", "mtu"), "1400");
    fireEvent.click(screen.getByRole("button", { name: "network as JSON" }));
    expect(controlOf("network").value).toBe('{\n  "mtu": 1400\n}');
    expect(screen.getAllByTestId(CREATION_IDS.field)).toHaveLength(1);

    type(controlOf("network"), '{"vlan": 3}');
    fireEvent.click(screen.getByRole("button", { name: "network as fields" }));
    expect(controlOf("network").value).toBe('{"vlan": 3}');
    expect(within(rowOf("network")).getByText("It stays JSON: its fields cannot hold this value.")).toBeTruthy();

    type(controlOf("network"), '{"mtu": 1300}');
    expect(screen.queryByText("It stays JSON: its fields cannot hold this value.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "network as fields" }));
    expect(controlOf("network", "mtu").value).toBe("1300");
    expect(sent()).toEqual([{ name: "network", value: { mtu: 1300 } }]);
  });

  it("has no way to JSON where the schema takes nothing else, and says why", () => {
    draw(classWith({ zones: { schema: { type: "array" } }, one: { schema: { type: "string", not: {} } } }));

    expect(screen.queryByRole("button", { name: /as JSON|as fields/ })).toBeNull();
    expect(within(rowOf("zones")).getByText("A list: write it as JSON.")).toBeTruthy();
    expect(within(rowOf("one")).getByText("A combination of schemas: write it as JSON.")).toBeTruthy();
  });

  it("says under it what the class says of it, its description as a text and never as markup", () => {
    const clusterClass = classWith({ region: REGION });
    const schema = { ...MTU.schema, description: "The <b>largest</b>\npacket", example: 1400 };
    const { container } = draw({
      ...clusterClass,
      status: {
        variables: [
          { name: "mtu", definitions: [{ from: "network", required: false, schema: { openAPIV3Schema: schema } }] },
        ],
      },
    });
    const row = rowOf("mtu");

    expect(container.querySelector("b")).toBeNull();
    expect(row.textContent).toContain("The <b>largest</b>\npacket");
    for (const words of ["from patch network", "Such as 1400", "From 500 to 9000"]) {
      expect(within(row).getByText(words)).toBeTruthy();
    }
    // In the row, which cuts it, and whole in its tooltip.
    expect(within(row).getAllByText("Left empty: 1500")).toHaveLength(2);
    expect(document.getElementById(controlOf("mtu").getAttribute("aria-describedby") ?? "")?.textContent).toContain(
      "From 500 to 9000",
    );
    // The class does nothing when one that it requires is left empty: the form refuses it.
    expect(rowOf("region").textContent).not.toContain("Left empty");
  });

  it("describes a choice through its group, since the choice of the host leaves that out", () => {
    draw(classWith({ tier: { schema: { type: "string", enum: ["a"], description: "How much it costs" } } }));

    const group = within(rowOf("tier")).getByRole("group");

    expect(group.contains(controlOf("tier"))).toBe(true);
    expect(document.getElementById(group.getAttribute("aria-describedby") ?? "")?.textContent).toContain(
      "How much it costs",
    );
  });

  it("shows what is refused under its own field, that of a member under the member, and tells that it was left", () => {
    const says = new Map<FieldId, FieldSays>([
      [FIELD.variable("storage", "mtu"), { problem: "From 500 to 9000.", refusals: [] }],
      [FIELD.variable("storage"), { refusals: ["the whole is refused"] }],
      [FIELD.variable("region"), { refusals: ["no such region"] }],
    ]);

    draw(classWith({ region: REGION, storage: { required: true, schema: NETWORK } }), { says });

    expect(within(rowOf("storage", "mtu")).getByText("From 500 to 9000.")).toBeTruthy();
    expect(within(rowOf("storage")).getByText("the whole is refused")).toBeTruthy();
    expect(within(rowOf("storage")).queryByText("From 500 to 9000.")).toBeNull();
    expect(within(rowOf("region")).getByText("no such region")).toBeTruthy();
    expect(controlOf("storage", "mtu").getAttribute("aria-invalid")).toBe("true");

    fireEvent.blur(controlOf("storage", "mtu"));
    expect(onLeave.mock.calls).toEqual([[FIELD.variable("storage", "mtu")]]);
  });
});
