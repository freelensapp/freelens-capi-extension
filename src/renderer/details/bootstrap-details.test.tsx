// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BootstrapDataView, KubeadmConfigurationView } from "./bootstrap-details";
import styles from "./cluster-details.module.scss";

import type { BootstrapDataSection } from "../../common/views/bootstrap-details";

// The cases of SPEC-0014, "Tests", "Unit", for the two sections of the nodes of the bootstrap kinds as they are drawn (P10,
// P11): their rows and their tooltips, with the words that the spec gives, written by hand. What the sections hold is the
// case of `bootstrap-details.test.ts`; their order in the details of a node, and that no marked text is in the page, are
// those of `object-details.test.tsx`.

const SECTION: BootstrapDataSection = { created: "No", why: undefined, secretName: undefined };
const TIME = "2025-12-31T23:59:20Z";

function dataOf(section: Partial<BootstrapDataSection>): HTMLElement {
  render(<BootstrapDataView section={{ ...SECTION, ...section }} />);
  return screen.getByTestId("capi-node-section-bootstrap-data");
}

// The text of a row without its tooltips, and the tooltips.
function valueOf(testId: string): string {
  const value = screen.getByTestId(testId).querySelector(".value")?.cloneNode(true) as Element;

  for (const hidden of value.querySelectorAll("[hidden]")) hidden.remove();
  return value.textContent ?? "";
}

function tooltipsOf(testId: string): (string | null)[] {
  return [...screen.getByTestId(testId).querySelectorAll("[hidden]")].map((hidden) => hidden.textContent);
}

afterEach(cleanup);

describe("Bootstrap data (SPEC-0014, P11)", () => {
  it.each(["Yes", "No"] as const)("says %s with no tooltip, and draws no row for a name that is unset", (created) => {
    const section = dataOf({ created });

    expect(within(section).getByRole("heading").textContent).toBe("Bootstrap data");
    expect(
      screen.getByTestId("capi-node-bootstrap-created").querySelector("[data-drawer-item-name]")?.textContent,
    ).toBe("Data Secret created");
    expect(valueOf("capi-node-bootstrap-created")).toBe(created);
    expect(tooltipsOf("capi-node-bootstrap-created")).toEqual([]);
    expect(screen.queryByTestId("capi-node-bootstrap-why")).toBeNull();
    expect(screen.queryByTestId("capi-node-bootstrap-secret")).toBeNull();
  });

  it("says in the tooltip of Unknown why it is not known, of this object and not of its Cluster", () => {
    dataOf({ created: "Unknown" });

    expect(valueOf("capi-node-bootstrap-created")).toBe("Unknown");
    expect(tooltipsOf("capi-node-bootstrap-created")).toEqual([
      "Its controller has written no status yet, or a value that this extension does not know.",
    ]);
  });

  it("nests why under the answer, with how long ago it was reported and the instant in its tooltip", () => {
    dataOf({
      why: {
        reason: "DataSecretGenerationFailed",
        words: "The data could not be built from this configuration",
        since: { state: "written", text: TIME },
      },
    });

    const why = within(screen.getByTestId("capi-node-bootstrap-created")).getByTestId("capi-node-bootstrap-why");

    expect(why.tagName).toBe("DIV");
    expect(why.children[0].textContent).toBe("The data could not be built from this configuration");
    expect(why.children[1].textContent).toMatch(/^reported ./);
    expect(tooltipsOf("capi-node-bootstrap-why")).toHaveLength(1);
  });

  it("says no age for a reason with no time", () => {
    dataOf({
      why: {
        reason: "WaitingForClusterInfrastructure",
        words: "Waiting for the infrastructure of the Cluster",
        since: undefined,
      },
    });

    expect(screen.getByTestId("capi-node-bootstrap-why").textContent).toBe(
      "Waiting for the infrastructure of the Cluster",
    );
  });

  it("names the data Secret as text that wraps, with that it is never read, and no link to it", () => {
    dataOf({ created: "Yes", secretName: "demo-control-plane-n4k7d" });

    const row = screen.getByTestId("capi-node-bootstrap-secret");

    expect(row.querySelector("[data-drawer-item-name]")?.textContent).toBe("Data Secret");
    expect(valueOf("capi-node-bootstrap-secret")).toBe("demo-control-plane-n4k7d");
    expect(tooltipsOf("capi-node-bootstrap-secret")).toEqual(["The extension never reads it."]);
    expect(row.querySelector(`.${styles.whole}`)?.querySelectorAll("wbr").length).toBeGreaterThan(0);
    expect(row.querySelectorAll("a, button")).toHaveLength(0);
  });
});

describe("Kubeadm configuration (SPEC-0014, P10)", () => {
  it("draws its rows in their order, and under them that the content is not shown, with why", () => {
    render(
      <KubeadmConfigurationView
        rows={[
          { id: "format", label: "Format", text: "ignition" },
          { id: "disk-setup", label: "Disk setup", text: "1 partition, 0 filesystems" },
        ]}
      />,
    );

    const section = screen.getByTestId("capi-node-section-kubeadm-configuration");

    expect(within(section).getByRole("heading").textContent).toBe("Kubeadm configuration");
    expect([...section.querySelectorAll("[data-drawer-item]")].map((row) => row.getAttribute("data-testid"))).toEqual([
      "capi-node-kubeadm-format",
      "capi-node-kubeadm-disk-setup",
      "capi-node-kubeadm-content",
    ]);
    expect([...section.querySelectorAll("[data-drawer-item-name]")].map((name) => name.textContent)).toEqual([
      "Format",
      "Disk setup",
      "Content",
    ]);
    expect(valueOf("capi-node-kubeadm-disk-setup")).toBe("1 partition, 0 filesystems");
    expect(valueOf("capi-node-kubeadm-content")).toBe("not shown");
    expect(tooltipsOf("capi-node-kubeadm-content")).toEqual([
      "This extension never shows the content of a kubeadm configuration: it can hold files, passwords and tokens. The object is in the Custom Resources of Freelens, for who may read it.",
    ]);
  });

  it("says that the content is not shown with no other row", () => {
    render(<KubeadmConfigurationView rows={[]} />);
    expect(screen.getByTestId("capi-node-kubeadm-content")).toBeDefined();
  });
});
