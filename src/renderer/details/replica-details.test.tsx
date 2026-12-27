// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { StatusMemo } from "../../common/views/context";
import { MachinesSectionView, machineResultsOf, RemediationSectionView, SelectorItem } from "./replica-details";

import type { SourceOptions } from "../../../test/view-sources";
import type { MachineSetObject } from "../../common/status/index";
import type { MachineCounts } from "../../common/views/machine-counts";
import type { ReplicaLinks } from "./replica-details";

// The parts that the details of a MachineDeployment and of a MachineSet share (SPEC-0009, P7), in the forms that the
// two kinds give them; the view of one object, its states, its reads and its clock are cases of the two kinds, in
// `machine-deployment-details.test.tsx` and `machine-set-details.test.tsx`.

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
});

describe("the parts of the sections that the two kinds share", () => {
  it("show the selector under the test id of the kind, and nothing while it is not set", () => {
    const { container, rerender } = render(<SelectorItem selector="pool=a" testIds="capi-machine-set" />);

    expect(screen.getByTestId("capi-machine-set-place-selector").querySelector(".value")?.textContent).toBe("pool=a");
    rerender(<SelectorItem selector={undefined} testIds="capi-machine-set" />);
    expect(container.textContent).toBe("");
  });

  it("show the bound with who remediates under it, inside its row, and the words alone, with no row, where there is no bound to say", () => {
    const { rerender } = render(
      <RemediationSectionView inFlight="No bound" who="It remediates." testIds="capi-machine-set" />,
    );
    const who = () => screen.queryByTestId("capi-machine-set-remediation-who");

    expect(screen.getByTestId("capi-machine-set-remediation").contains(who())).toBe(true);

    rerender(<RemediationSectionView inFlight={undefined} who="It remediates none." testIds="capi-machine-set" />);
    expect(screen.queryByTestId("capi-machine-set-remediation")).toBeNull();
    expect(who()?.textContent).toBe("It remediates none.");

    rerender(<RemediationSectionView inFlight="No bound" who={undefined} testIds="capi-machine-set" />);
    expect(screen.getByTestId("capi-machine-set-remediation")).toBeDefined();
    expect(who()).toBeNull();
  });

  it.each([
    ["MachineDeployment", "capi-machine-deployment"],
    ["MachineSet", "capi-machine-set"],
  ] as const)(
    "show the count of the Machines of a %s as a button that opens what the caller gives for it, with whose they are in the tooltip (P10)",
    (kind, testIds) => {
      const open = vi.fn<() => void>();
      const machines = vi.fn<NonNullable<ReplicaLinks["machines"]>>((of, name) => ({
        open,
        opens: `owner:${of}/${name}`,
      }));

      render(
        <MachinesSectionView
          machines={{ state: "counted", total: 2, counts: "2 Machines: 2 Healthy" }}
          kind={kind}
          name="an-owner"
          links={{ machines }}
          counted="Those that it controls."
          of={{ testIds, noStatus: "" }}
        />,
      );

      const button = screen.getByRole("button");

      expect(machines.mock.calls).toEqual([[kind, "an-owner"]]);
      expect(button.textContent).toBe("2 Machines: 2 Healthy");
      expect(button.getAttribute("aria-label")).toBe(`Open the 2 Machines of ${kind} an-owner`);
      expect(button.getAttribute("data-capi-opens")).toBe(`owner:${kind}/an-owner`);
      expect(screen.getByTestId(`${testIds}-machine-counts-tooltip`).textContent).toBe("Those that it controls.");
      fireEvent.click(button);
      expect(open).toHaveBeenCalledTimes(1);
    },
  );

  it.each<[string, MachineCounts, string]>([
    ["none", { state: "none" }, "0 Machines"],
    [
      "not read",
      { state: "not-read", why: "Not read. It was refused.", messages: ["forbidden"], permission: undefined },
      "Not read. It was refused.",
    ],
  ])(
    "show the Machines %s in words with no button, also where the caller gives the door",
    (_state, machines, words) => {
      render(
        <MachinesSectionView
          machines={machines}
          kind="MachineSet"
          name="a-set"
          links={{ machines: () => ({ open: () => undefined, opens: "owner:any" }) }}
          counted="Those that it controls."
          of={{ testIds: "capi-machine-set", noStatus: "" }}
        />,
      );

      expect(screen.getByTestId("capi-machine-set-machine-count").textContent).toContain(words);
      expect(screen.queryByRole("button")).toBeNull();
    },
  );

  it.each<[string, MachineCounts, string]>([
    ["counted", { state: "counted", total: 2, counts: "2 Machines: 2 Healthy" }, "2 Machines: 2 Healthy"],
    ["none", { state: "none" }, "0 Machines"],
  ])(
    "show the Machines %s in words with no button where the caller gives no door, and whose they are in the tooltip",
    (_state, machines, words) => {
      render(
        <MachinesSectionView
          machines={machines}
          kind="MachineSet"
          name="a-set"
          links={{}}
          counted="Those that it controls."
          of={{ testIds: "capi-machine-set", noStatus: "" }}
        />,
      );

      const count = screen.getByTestId("capi-machine-set-machine-count");

      expect(count.textContent).toContain(words);
      expect(count.textContent).toContain("Those that it controls.");
      expect(screen.queryByRole("button")).toBeNull();
    },
  );
});

describe("the results of the Machines of a MachineSet, for the clock of the view", () => {
  // The results of the Machines that the MachineSet of `healthy` controls, over the reads of the case.
  function resultsWith(options: SourceOptions) {
    const objects = objectsOfStates(["healthy"]);
    const set = objects.find(({ kind }) => kind === "MachineSet");

    if (set === undefined) throw new Error("No MachineSet in the fixture of healthy");
    // The Machine of the control plane is none of them.
    expect(objects.filter(({ kind }) => kind === "Machine").length).toBeGreaterThan(2);

    const index = sourceOf(objects, options).index();

    return [
      ...machineResultsOf(index, set as unknown as MachineSetObject, set.getNs() ?? "", CAPTURE, new StatusMemo()),
    ];
  }

  it("are one for each that it controls, and none while they are not read", () => {
    expect(resultsWith({})).toHaveLength(2);
    expect(resultsWith({ pending: ["machines"] })).toEqual([]);
  });
});
