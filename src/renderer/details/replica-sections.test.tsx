// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { templateFieldsOf, templateRows } from "../../common/views/replica-sections";
import {
  ReplicasSectionView,
  TemplateRowsView,
  TemplateSectionView,
  TopologyItem,
  VersionsSectionView,
} from "./replica-sections";

import type { ReplicasSetBy } from "../../common/views/replica-cells";

// What the components of the module of SPEC-0010, P2 give the kinds that no view of the repository draws yet, as their
// specs take them: the answer to who sets the replicas of a MachineSet, its controller (SPEC-0009, P8), and the rows of
// a template in the section of another title, as the classes of a ClusterClass have them (SPEC-0012, "The details", 6
// and 7); and the label of a version that comes from a deprecated field (SPEC-0028, P11), and the row Topology with the
// test id of the caller (SPEC-0010, P1; SPEC-0011, P5). What the module draws of a MachinePool is in `machine-pool-details.test.tsx`.

const seconds = (milliseconds: number) => `${milliseconds / 1000}s`;

afterEach(cleanup);

// The rows of an element, each by its name and its words.
function rowsOf(element: Element): string[] {
  return [...element.querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${row.querySelector(".value")?.textContent}`,
  );
}

describe("who sets the replicas (SPEC-0009, P8; SPEC-0010, P2)", () => {
  const setBy: ReplicasSetBy = {
    answers: [{ text: "set by its MachineDeployment", tooltip: [], target: "controller" }],
    text: "set by its MachineDeployment",
    tooltip: [],
    bounds: undefined,
    search: [],
    pending: false,
  };
  const counters = [{ label: "Desired", text: "3 Machines", pending: false, tooltip: [] }];

  it("opens the controller of the object where the caller gives its target, and is text where it gives that of the Cluster alone", () => {
    const open = vi.fn();
    const { rerender } = render(
      <ReplicasSectionView
        counters={counters}
        setBy={setBy}
        targets={{ controller: { open, opens: "node:md-0" } }}
        testIds="capi-machine-set"
      />,
    );
    const answer = within(screen.getByTestId("capi-machine-set-set-by")).getByRole("button");

    expect(answer.textContent).toBe("set by its MachineDeployment");
    expect(answer.getAttribute("data-capi-opens")).toBe("node:md-0");
    fireEvent.click(answer);
    expect(open).toHaveBeenCalledTimes(1);

    rerender(
      <ReplicasSectionView
        counters={counters}
        setBy={setBy}
        targets={{ cluster: { open, opens: "cluster:a/a" } }}
        testIds="capi-machine-set"
      />,
    );
    expect(rowsOf(screen.getByTestId("capi-machine-set-section-replicas"))).toEqual([
      "Desired: 3 Machines, set by its MachineDeployment",
    ]);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("the versions reported (SPEC-0010, P5; SPEC-0028, P11)", () => {
  it("carry the label deprecated where they come from a deprecated field, and no label otherwise", () => {
    render(
      <VersionsSectionView
        versions={{
          wanted: { text: "v1.37.0", tooltip: undefined },
          reported: [
            { text: "v1.37.0: 2 Machines", pending: false },
            { text: "v1.36.4", pending: false, deprecated: true },
          ],
          noneWhy: undefined,
        }}
        testIds="capi-control-plane"
      />,
    );

    const lines = screen.getByTestId("capi-control-plane-version-reported").querySelector(".value")?.children ?? [];

    expect([...lines].map((line) => line.textContent)).toEqual(["v1.37.0: 2 Machines", "v1.36.4deprecated"]);
  });
});

describe("the row Topology (SPEC-0010, P1; SPEC-0011, P5)", () => {
  it("takes the test id of the caller, with its words, and a tooltip where the row has one alone", () => {
    render(
      <>
        <TopologyItem topology={{ text: "managed", tooltip: undefined }} testIds="with-none" />
        <TopologyItem topology={{ text: "N/A, managed", tooltip: "no label" }} testIds="with-one" />
      </>,
    );

    const none = screen.getByTestId("with-none-place-topology");
    const one = screen.getByTestId("with-one-place-topology");

    expect(none.querySelector("[data-drawer-item-name]")?.textContent).toBe("Topology");
    expect(none.querySelector(".value")?.textContent).toBe("managed");
    expect(none.querySelector("[hidden]")).toBeNull();
    expect(one.querySelector("[hidden]")?.textContent).toBe("no label");
  });
});

describe("the rows of a template (SPEC-0010, P2)", () => {
  const rowsWith = (minReadySeconds: number) =>
    templateRows("MachineDeployment", templateFieldsOf({ spec: { minReadySeconds } }), seconds);

  it("stand alone, with no title of the section Template and with the test ids of the caller, so that a view shows many", () => {
    render(
      <>
        <section data-testid="first">
          <TemplateRowsView rows={rowsWith(30)} testIds="class-a" />
        </section>
        <section data-testid="second">
          <TemplateRowsView rows={rowsWith(60)} testIds="class-b" />
        </section>
      </>,
    );

    const unset = "Node deletion: not set: a Machine takes 10s when it is created";

    expect(rowsOf(screen.getByTestId("first"))).toEqual(["Min ready: 30s", unset]);
    expect(rowsOf(screen.getByTestId("second"))).toEqual(["Min ready: 60s", unset]);
    expect(screen.queryByText("Template")).toBeNull();
    expect(screen.getByTestId("class-a-template-min-ready")).not.toBe(screen.getByTestId("class-b-template-min-ready"));
  });

  it("are those of the section Template, which gives them its title and the rows of the caller after them", () => {
    render(
      <TemplateSectionView rows={rowsWith(30)} testIds="capi-machine-set">
        <p data-testid="own">own</p>
      </TemplateSectionView>,
    );

    const section = screen.getByTestId("capi-machine-set-section-template");

    expect(within(section).getByText("Template")).toBeDefined();
    expect(rowsOf(section)[0]).toBe("Min ready: 30s");
    expect(
      within(section)
        .getByTestId("capi-machine-set-template-node-deletion")
        .compareDocumentPosition(within(section).getByTestId("own")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
