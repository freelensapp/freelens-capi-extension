// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { viewHostOfMocks } from "../../../test/view-host";
import { CONTROL_PLANE_TEMPLATE } from "../../common/views/references";
import { TemplateButton, templateDoorOf } from "./template-door";

// The button to the details of a KubeadmControlPlaneTemplate, one for the row Made from of a control plane and for the
// reference of a ClusterClass (SPEC-0011, P7, P13; SPEC-0012, P8). Where each view draws it is a case of its details.

const TEMPLATE = { ...CONTROL_PLANE_TEMPLATE, namespace: "a-namespace", name: "a-template" };
const ADDRESS = "controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/a-namespace/a-template";

afterEach(cleanup);

describe("the door to the details of a KubeadmControlPlaneTemplate (SPEC-0011, P7, P13)", () => {
  it("opens the page of the control planes at its address, which its word says, once pressed and not before", () => {
    const { openControlPlane } = viewHostOfMocks();
    const door = templateDoorOf(openControlPlane, TEMPLATE);

    expect(door.opens).toBe(`control-plane:${ADDRESS}`);
    expect(openControlPlane).not.toHaveBeenCalled();
    door.open();
    expect(openControlPlane.mock.calls).toEqual([[TEMPLATE]]);
  });

  it("is a button with the kind and the name in it, its label, its lines in the tooltip, and a click that stops there", () => {
    const { openControlPlane } = viewHostOfMocks();
    const outside = vi.fn();

    render(
      // The parent stands for what holds the button in a view.
      <div onClick={outside}>
        <TemplateButton
          text="KubeadmControlPlaneTemplate a-template"
          name="a-template"
          door={templateDoorOf(openControlPlane, TEMPLATE)}
          lines={["one line", "another"]}
          testId="a-button"
        />
      </div>,
    );

    const button = screen.getByRole("button", { name: "Open KubeadmControlPlaneTemplate a-template" });

    expect(button.textContent).toBe("KubeadmControlPlaneTemplate a-template");
    expect(button.getAttribute("data-testid")).toBe("a-button");
    expect(button.getAttribute("data-capi-opens")).toBe(`control-plane:${ADDRESS}`);
    expect([...document.querySelectorAll("[hidden] > *")].map((line) => line.textContent)).toEqual([
      "one line",
      "another",
    ]);

    fireEvent.click(button);
    expect(openControlPlane.mock.calls).toEqual([[TEMPLATE]]);
    expect(outside).not.toHaveBeenCalled();
  });
});
