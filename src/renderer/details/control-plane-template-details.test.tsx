// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { at } from "../../../test/status-objects";
import { controlPlaneTemplateDetailsOf } from "../../common/views/control-plane-template-details";
import { CONTROL_PLANE_DETAIL_WORDS, CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { ControlPlaneTemplateSections } from "./control-plane-template-details";

import type { KubeObjectData } from "../../common/status/index";

// The cases of SPEC-0011, "Tests", "Unit", for the four sections of the details of a KubeadmControlPlaneTemplate (P13):
// each row, its words and its tooltip, set and unset, over the template of `healthy` and over one that sets every field
// that the view shows; the state of one that is deleting; and an error in one section, which leaves the others. The data
// of the rows are the cases of `src/common/views/control-plane-template-details.test.ts`, and the drawer around the
// sections those of `control-plane-template-details-drawer.test.tsx`.

const KIND = "KubeadmControlPlaneTemplate";
const HELD = "kubectl.kubernetes.io/last-applied-configuration";
const SECTIONS = ["status", "rollout", "remediation", "template"].map(
  (name) => `capi-template-details-section-${name}`,
);

type Fields = Record<string, unknown>;

const [HEALTHY] = ofKind<KubeObjectData>(fixtureSet("healthy"), KIND);

function templateOf(template: Fields, metadata: Fields = {}): KubeObjectData {
  return {
    apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    kind: KIND,
    metadata: { name: "some-template", namespace: "some-namespace", ...metadata },
    spec: { template },
  } as unknown as KubeObjectData;
}

// A template that sets every field that the view shows.
const FULL = templateOf({
  metadata: { labels: { tier: "control-plane" }, annotations: { owner: "platform", [HELD]: "marked-held-back" } },
  spec: {
    rollout: {
      strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge: 0 } },
      after: at(3600),
      before: { certificatesExpiryDays: 21 },
    },
    remediation: { maxRetry: 5, retryPeriodSeconds: 90, minHealthyPeriodSeconds: 10800 },
    machineTemplate: {
      metadata: { labels: { zone: "a" }, annotations: { note: "kept" } },
      spec: {
        deletion: { nodeDrainTimeoutSeconds: 60, nodeVolumeDetachTimeoutSeconds: 0, nodeDeletionTimeoutSeconds: 10 },
        taints: [{ key: "dedicated", value: "etcd", effect: "NoSchedule", propagation: "Always" }],
      },
    },
    machineNaming: { template: "{{ .kubeadmControlPlane.name }}-{{ .random }}" },
  },
});

const sectionsOf = (object: KubeObjectData, resetKey = "1") => (
  <ControlPlaneTemplateSections details={controlPlaneTemplateDetailsOf(object, CAPTURE)} resetKey={resetKey} />
);

const sectionIds = () =>
  [...document.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));

// The rows of a section, each with its name, its words and the lines of its tooltips.
function rowsOf(section: string): [string | null | undefined, string | null | undefined, (string | null)[]][] {
  return [...screen.getByTestId(section).querySelectorAll("[data-drawer-item]")].map((row) => {
    const value = row.querySelector(".value")?.cloneNode(true) as HTMLElement;
    const lines = [...value.querySelectorAll("[hidden] > *")].map((line) => line.textContent);

    for (const hidden of value.querySelectorAll("[hidden]")) hidden.remove();
    return [row.querySelector("[data-drawer-item-name]")?.textContent, value.textContent, lines];
  });
}

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the sections of a KubeadmControlPlaneTemplate (SPEC-0011, P13)", () => {
  it("are the four of the spec in their order, whatever the template sets", () => {
    render(sectionsOf(HEALTHY));
    expect(sectionIds()).toEqual(SECTIONS);
    cleanup();

    render(sectionsOf(FULL));
    expect(sectionIds()).toEqual(SECTIONS);
    expect([...document.querySelectorAll("h6")].map((title) => title.textContent)).toEqual([
      "Status",
      "Rollout",
      "Remediation",
      "Template",
    ]);
  });

  it("read not set in every row of the Rollout and of the Remediation of a template that sets none, each with what a control plane does then, and no Rollout after", () => {
    render(sectionsOf(HEALTHY));

    expect(rowsOf(SECTIONS[1])).toEqual([
      ["Strategy", "not set", [CONTROL_PLANE_TEMPLATE_WORDS.strategyUnset]],
      ["Certificates threshold", "not set", [CONTROL_PLANE_TEMPLATE_WORDS.thresholdUnset]],
    ]);
    expect(rowsOf(SECTIONS[2])).toEqual([
      ["Max retries", "not set", [CONTROL_PLANE_TEMPLATE_WORDS.maxRetriesUnset]],
      ["Retry period", "not set", [CONTROL_PLANE_TEMPLATE_WORDS.retryPeriodUnset]],
      ["Min healthy period", "not set", [CONTROL_PLANE_TEMPLATE_WORDS.minHealthyPeriodUnset]],
    ]);
  });

  it("show each field of the Rollout and of the Remediation that a template sets, with the words of a control plane", () => {
    render(sectionsOf(FULL));

    expect(rowsOf(SECTIONS[1])).toEqual([
      ["Strategy", "RollingUpdate, max surge 0", [CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote]],
      ["Rollout after", at(3600), [CONTROL_PLANE_DETAIL_WORDS.rolloutAfterNote]],
      ["Certificates threshold", expect.stringContaining("21"), []],
    ]);
    expect(rowsOf(SECTIONS[2])).toEqual([
      ["Max retries", "5", []],
      ["Retry period", "90s", []],
      ["Min healthy period", "3h", [CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote]],
    ]);
  });

  it("say that the max surge is not set after a type that is set alone, and that an instant has passed", () => {
    render(sectionsOf(templateOf({ spec: { rollout: { strategy: { type: "RollingUpdate" }, after: at(-60) } } })));

    expect(rowsOf(SECTIONS[1]).slice(0, 2)).toEqual([
      ["Strategy", "RollingUpdate, max surge not set", [CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote]],
      ["Rollout after", `${at(-60)}, passed`, [CONTROL_PLANE_DETAIL_WORDS.rolloutAfterNote]],
    ]);
  });

  it("show in the Template the labels and the annotations of the control plane, then those of its Machines with the limits and the taints, the names, and that the kubeadm configuration is not shown", () => {
    render(sectionsOf(FULL));

    expect(rowsOf(SECTIONS[3])).toEqual([
      ["Control plane labels", "tier=control-plane", []],
      [
        "Control plane annotations",
        `owner=platform${HELD}: held, and not shown, since it copies the spec of the object as it was applied`,
        [],
      ],
      ["Node drain", "limit 60s", []],
      ["Volume detach", "no limit", []],
      ["Node deletion", "limit 10s", []],
      [
        "Taints",
        "dedicated, value etcd, effect NoSchedule, propagation AlwaysReach the Node only while the feature gate MachineTaintPropagation is on.",
        [],
      ],
      ["Labels", "zone=a", []],
      ["Annotations", "note=kept", []],
      ["Machine names", "{{ .kubeadmControlPlane.name }}-{{ .random }}", [CONTROL_PLANE_DETAIL_WORDS.machineNamesNote]],
      ["Kubeadm configuration", "not shown", [CONTROL_PLANE_DETAIL_WORDS.notShownNote]],
    ]);
    expect(document.documentElement.outerHTML).not.toContain("marked-held-back");
  });

  it("show in the Template of one that sets none of it the row of the kubeadm configuration alone, and always what the topology of a Cluster writes, after the rows", () => {
    render(sectionsOf(HEALTHY));

    const section = screen.getByTestId(SECTIONS[3]);

    expect(rowsOf(SECTIONS[3]).map(([name]) => name)).toEqual(["Kubeadm configuration"]);
    expect(section.lastElementChild?.textContent).toBe(CONTROL_PLANE_TEMPLATE_WORDS.writtenByTopology);
  });
});

describe("the Status of a KubeadmControlPlaneTemplate (SPEC-0011, P13, 2)", () => {
  it("says that the kind has none, with no activity", () => {
    render(sectionsOf(HEALTHY));

    expect(screen.getByTestId("capi-template-details-no-status").textContent).toBe(
      "A KubeadmControlPlaneTemplate has no status.",
    );
    expect(rowsOf(SECTIONS[0])).toEqual([]);
  });

  it("says Deleting, with its time, for one that is deleting, beside those words", () => {
    render(sectionsOf(templateOf({}, { deletionTimestamp: at(-30) })));

    const rows = rowsOf(SECTIONS[0]);

    expect(rows.map(([name]) => name)).toEqual(["Activity"]);
    expect(rows[0][1]).toMatch(/^Deleting/);
    expect(rows[0][1]).toContain(at(-30));
    expect(screen.getByTestId("capi-template-details-no-status")).toBeDefined();
  });
});

describe("an error in one section (SPEC-0004, P15)", () => {
  it.each([
    [SECTIONS[0], "Activity"],
    [SECTIONS[1], "Strategy"],
    [SECTIONS[2], "Max retries"],
    [SECTIONS[3], "Kubeadm configuration"],
  ])(
    "shows the error view of the host in the place of %s alone, and draws it again for another version of the template",
    (id, broken) => {
      const item = Renderer.Component.DrawerItem;
      const draw = item.getMockImplementation();
      const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const restore = () => {
        if (draw !== undefined) item.mockImplementation(draw);
      };
      const deleting = templateOf({}, { deletionTimestamp: at(-30) });
      const failed = () => document.querySelectorAll(".ErrorBoundary");

      onTestFinished(() => {
        restore();
        written.mockRestore();
      });
      item.mockImplementation((props) => {
        if (props.name === broken) throw new Error("the section broke");
        return draw?.(props) ?? null;
      });

      const { rerender } = render(sectionsOf(deleting));

      expect(failed()).toHaveLength(1);
      expect(sectionIds()).toEqual(SECTIONS.filter((each) => each !== id));

      restore();
      rerender(sectionsOf(deleting));
      expect(failed()).toHaveLength(1);
      rerender(sectionsOf(deleting, "2"));
      expect(failed()).toHaveLength(0);
      expect(sectionIds()).toEqual(SECTIONS);
    },
  );
});
