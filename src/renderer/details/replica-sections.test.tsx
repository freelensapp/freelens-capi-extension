// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Renderer } from "@freelensapp/extensions";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { templateFieldsOf, templateRows } from "../../common/views/replica-sections";
import { MarkView } from "../components/marks";
import styles from "./cluster-details.module.scss";
import {
  MachineCountsView,
  ReplicasSectionView,
  TemplateRowsView,
  TemplateSectionView,
  TopologyItem,
  VersionsSectionView,
  Words,
} from "./replica-sections";

import type { MachineCounts } from "../../common/views/machine-counts";
import type { ReplicasSetBy } from "../../common/views/replica-cells";

// What the components of the module of SPEC-0010, P2 give the kinds that no view of the repository draws yet, as their
// specs take them: the answer to who sets the replicas of a MachineSet, its controller (SPEC-0009, P8), and the rows of
// a template in the section of another title, as the classes of a ClusterClass have them (SPEC-0012, "The details", 6
// and 7); and the label of a version that comes from a deprecated field (SPEC-0028, P11), and the row Topology with the
// test id of the caller (SPEC-0010, P1; SPEC-0011, P5); and the count of the Machines in each of its states (SPEC-0009,
// P10; SPEC-0010, P9; SPEC-0011, P10). What the module draws of a MachinePool is in `machine-pool-details.test.tsx`, and
// of a MachineDeployment in `machine-deployment-details.test.tsx`.

const seconds = (milliseconds: number) => `${milliseconds / 1000}s`;

afterEach(cleanup);

// The rows of an element, each by its name and its words.
function rowsOf(element: Element): string[] {
  return [...element.querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${row.querySelector(".value")?.textContent}`,
  );
}

describe("a text with a tooltip in the details", () => {
  const { DrawerItem, Table, TableCell, TableRow } = Renderer.Component;
  // The selector of the rule of the stylesheet that makes a value wrap, as the page has it.
  const sheet = readFileSync(join(process.cwd(), "src", "renderer", "details", "cluster-details.module.scss"), "utf8");
  const wraps = (/^(\.details .*) \{\n  white-space: normal;/m.exec(sheet)?.[1] ?? "")
    .replace(/:global\(([^)]*)\)/g, "$1")
    .replace(".details", `.${styles.details}`);

  it("wraps in a value, where the host cuts it, and a mark, a label of the host and a cell of a table keep their line", () => {
    render(
      <div className={styles.details}>
        <DrawerItem name="By">
          <Words text="a long text" lines={["why"]} testId="value" />
          <MarkView mark={{ word: "Healthy", tone: "ok" }} data-testid="mark" />
        </DrawerItem>
        <DrawerItem name="Labels" className="labelsOnly">
          <div data-testid="label">a=b</div>
        </DrawerItem>
        <Table>
          <TableRow>
            <TableCell>
              <Words text="a name" lines={["whole"]} testId="cell" />
            </TableCell>
          </TableRow>
        </Table>
      </div>,
    );

    expect(["value", "mark", "label", "cell"].filter((id) => screen.getByTestId(id).matches(wraps))).toEqual(["value"]);
  });
});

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

  // The object still has 3: the number of the entry stands out of the link, with why in the tooltip (SPEC-0018, P9).
  it("says after the topology the number that it asks for, while the object holds another", () => {
    const text = "set by the topology of its Cluster";
    const answer = { text, tooltip: ["A line of the answer."], target: "cluster" } as const;
    const cluster = { open: vi.fn(), opens: "cluster:a/a" } as const;
    const show = (asks: { asks?: number }, targets = {}) => {
      cleanup();
      render(
        <ReplicasSectionView
          counters={counters}
          setBy={{ ...setBy, text, answers: [{ ...answer, ...asks }] }}
          targets={targets}
          testIds="capi-machine-set"
        />,
      );

      const shown = screen.getByTestId("capi-machine-set-set-by");

      return {
        words: shown.textContent,
        lines: [...(shown.nextElementSibling?.children ?? [])].map((line) => line.textContent),
      };
    };

    for (const targets of [{ cluster }, {}]) {
      expect(show({ asks: 5 }, targets)).toEqual({
        words: `${text}, which asks for 5`,
        lines: ["A line of the answer.", "The topology has not given this number to the object yet."],
      });
      expect(show({}, targets)).toEqual({ words: text, lines: ["A line of the answer."] });
    }
    show({ asks: 0 }, { cluster });
    expect(screen.getByRole("button").textContent).toBe(text);
    expect(screen.getByTestId("capi-machine-set-set-by").textContent).toBe(`${text}, which asks for 0`);
  });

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

  it("end the row Desired, and no other, with the button that scales the object where the caller gives it, outside what the row says (SPEC-0018, P2)", () => {
    const object = { kind: "MachineSet", namespace: "a", name: "set", cluster: "a" } as const;

    render(
      <ReplicasSectionView
        counters={[...counters, { label: "Current", text: "2 Machines", pending: false, tooltip: [] }]}
        setBy={{ ...setBy, bounds: { text: "Autoscaler bounds: 1 to 5", tooltip: "why" } }}
        targets={{}}
        scale={{ state: "off", object, why: "Why.", gone: false }}
        testIds="capi-machine-set"
      />,
    );

    const button = screen.getByRole("button", { name: "Scale MachineSet set" });

    expect(button.closest("[data-drawer-item]")).toBe(screen.getByTestId("capi-machine-set-counter-desired"));
    // The sessions read the words of the row by these.
    expect(
      ["counter-desired-value", "set-by", "autoscaler-bounds"].map(
        (id) => screen.getByTestId(`capi-machine-set-${id}`).textContent,
      ),
    ).toEqual(["3 Machines", "set by its MachineDeployment", "Autoscaler bounds: 1 to 5"]);
    expect(
      screen.getByTestId("capi-machine-set-autoscaler-bounds").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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

describe("the count of the Machines that an object controls (SPEC-0009, P10; SPEC-0010, P9; SPEC-0011, P10)", () => {
  const open = vi.fn();
  const DOOR = { open, opens: "owner:cluster.x-k8s.io/MachinePool/one/pool" } as const;
  const show = (machines: MachineCounts, door: typeof DOOR | undefined = DOOR) =>
    render(
      <MachineCountsView
        machines={machines}
        kind="MachinePool"
        name="pool"
        door={door}
        tooltip={["how they are found"]}
        none={<b>none here</b>}
        of={{ testIds: "capi-any", noStatus: "" }}
      >
        <i>after the count</i>
      </MachineCountsView>,
    ).container;

  it("is a button that opens what the caller gives, named by the object, and text with no door, each with the tooltip and what the kind says after it", () => {
    const counted: MachineCounts = { state: "counted", total: 3, counts: "3 Machines: 1 Unhealthy, 2 Healthy" };

    show(counted);

    const button = screen.getByRole("button");

    expect(button.textContent).toBe("3 Machines: 1 Unhealthy, 2 Healthy");
    expect(button.getAttribute("aria-label")).toBe("Open the 3 Machines of MachinePool pool");
    expect(button.getAttribute("data-capi-opens")).toBe(DOOR.opens);
    expect(screen.getByTestId("capi-any-machine-counts-tooltip").textContent).toBe("how they are found");
    expect(
      button.compareDocumentPosition(screen.getByText("after the count")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(button);
    expect(open).toHaveBeenCalledTimes(1);
    cleanup();

    render(
      <MachineCountsView
        machines={counted}
        kind="MachinePool"
        name="pool"
        door={undefined}
        tooltip={[]}
        none={null}
        of={{ testIds: "capi-any", noStatus: "" }}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("capi-any-machine-counts").textContent).toBe("3 Machines: 1 Unhealthy, 2 Healthy");
  });

  it("is the number with the spinner while one of them waits for an input, and the spinner alone while they load", () => {
    show({ state: "counted", total: 1, counts: undefined });
    expect(screen.getByRole("button").textContent).toBe("1 Machine");
    expect(screen.getByRole("button").getAttribute("aria-label")).toBe("Open the 1 Machine of MachinePool pool");
    expect(screen.getByTestId("capi-details-spinner")).toBeDefined();
    cleanup();

    show({ state: "pending" });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("capi-details-spinner")).toBeDefined();
  });

  it("is what the kind says of an object with none, and why they are not read with the answer and the permission", () => {
    expect(show({ state: "none" }).innerHTML).toBe("<b>none here</b>");
    cleanup();

    show({ state: "not-read", why: "Not read.", messages: ["forbidden"], permission: "list on machines" });
    expect(screen.getByTestId("capi-any-machines-unread").textContent).toBe("Not read.");
    expect(screen.getByText("forbidden")).toBeDefined();
    expect(screen.getByTestId("capi-any-permission").textContent).toContain("Reading it takes list on machines");
  });
});
